// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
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
  oQeScopeAdd_(PD);
  ['dir@p.com|D', 'sales@p.com|SC2', 'view@p.com|SC1', 'yard@p.com|YW2'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'D' ? oDir_() : p[1] === 'SC2' ? { SC: 2 } : p[1] === 'SC1' ? { SC: 1 } : { YW: 2, PS: 1 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  var PMADE = 0, PAMT = [], PCOLS = [], PSKIP = []; QF5_STUB_ = { make: function (d, w, n) { PAMT.push(w + ':' + OTR_OPT_.amounts + ':' + OTR_OPT_.partners); PCOLS.push(String(OTR_OPT_.cols)); PSKIP.push(Object.keys(OTR_OPT_.skip || {}).join() + '|' + OTR_OPT_.partners); specTrack_(d); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  PD.insert('Items', [{ ItemCode: 'RM-0001', Name: 'MS pipe 48.3 mm', Unit: 'm', WeightKg: 3.56, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RL-B8S', Name: 'B8 standard', Unit: 'pc', WeightKg: 5, StockTracked: 'Yes', Status: 'Active' }, { ItemCode: 'RL-B8L', Name: 'B8 ledger', Unit: 'pc', WeightKg: 3, StockTracked: 'Yes', Status: 'Active' }]);
  oCtUp_(PD); PD.insert('Jobs', [{ JobNo: 'CAE/J/2026/701', CustID: 'CUST-0001', JobType: 'Rental', Status: 'On hire', OrderKind: 'WO', ClientWONo: 'WO-7', ClientWODate: new Date(2026, 3, 1), ContractValue: 90000 }]);`);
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
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]');
  const sel = (s, v) => { const e = $(s); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const at = (c, l) => V(`Math.round(((oStQty_(PD)['${c}'] || {})['${l}'] || 0) * 1000) / 1000`);
  const ws = async () => { click(tile('stock')); await wait(80); click($('#sws')); await wait(120); };
  await login('dir@p.com'); await ws();
  ok('B8P1 workshop screen from Stock: 4 actions (Director), empty list', !!$('#wsin') && !!$('#wspr') && !!$('#wsrp') && !!$('#wsss') && /Nothing yet/.test($('#wsl').textContent) && V("PD.hasTab('StockIns')") === true, $('#wsl').textContent);
  click($('#wsin')); await wait(30); sel('#wii', 'RM-0001');
  ok('B8P2 receive: unit follows the item (m), units list has kg / tonne / nos', $('#wiu').value === 'm' && ['kg', 'tonne', 'nos'].every(u => $$('#wiu option').some(o => o.value === u)) && !!$('#wic'));
  sel('#wiu', 'kg'); type($('#wiq'), '712'); type($('#wic'), '100');
  ok('B8P3 receive: kg -> m shown from the weight per m', /= 200 m into stock/.test($('#wih').textContent), $('#wih').textContent);
  sel('#wif', 'Own stock'); /* B20: what it is for (required) */
  click($('#dyes')); await wait(150);
  ok('B8P4 GRN posted + listed, 200 m in the yard', /CAE\/GRN\/2026\/001 posted: 200 m/.test(toast()) && /CAE\/GRN\/2026\/001/.test($('#wsl').textContent) && at('RM-0001', 'LOC-YARD') === 200, toast());
  click($('#wspr')); await wait(30);
  const L = (box, i) => $$(box + ' .ws-ol')[i];
  sel('#wpi .wli', 'RM-0001'); type($('#wpi .wlq'), '120');
  sel('#wpo .wli', 'RL-B8S'); type($('#wpo .wlq'), '20'); click($('#wpoa')); await wait(5);
  const o2 = L('#wpo', 1); o2.querySelector('.wli').value = 'RL-B8L'; o2.querySelector('.wli').dispatchEvent(new w.Event('change', { bubbles: true })); type(o2.querySelector('.wlq'), '10'); type($('#wpk'), '5');
  ok('B8P5 production: weight check line (427.2 kg used, 130 made + 5 scrap: not equal)', /used 427[.,]2 kg · made 130 kg \+ scrap 5 kg — check/.test($('#wph').textContent), $('#wph').textContent);
  sel('#wpf', 'Sale stock'); /* B20 */
  click($('#dyes')); await wait(150);
  ok('B8P6 production posted: 80 m left, 20 + 10 made, 5 kg scrap', /CAE\/PRD\/2026\/001 posted: 2 items made/.test(toast()) && at('RM-0001', 'LOC-YARD') === 80 && at('RL-B8S', 'LOC-YARD') === 20 && at('RL-B8L', 'LOC-YARD') === 10 && at('SCR-0001', 'LOC-SCRAP') === 5, toast());
  click($('#wspr')); await wait(30); sel('#wpi .wli', 'RM-0001'); type($('#wpi .wlq'), '1'); click($('#dyes')); await wait(30);
  ok('B8P7 production with nothing made: stopped in the form', /Add what was used and what was made/.test($('#derr').textContent) && V("PD.rows('Productions').length") === 1);
  w.closeDlg();
  V(`PD.insert('Damage', { DamageID: 'DMG-08001', ItemCode: 'RL-B8S', QtyDamaged: 2, Status: 'Open', JobNo: '' }); PD.insert('StockMoves', { MoveID: 'MV-B8P1', MoveDate: new Date(2026, 10, 19), ItemCode: 'RL-B8S', Qty: 2, FromLoc: 'LOC-YARD', ToLoc: 'LOC-REPAIR', RefType: 'Transfer', RefNo: 'B8T', JobNo: '' });`);
  click($('#wsb')); await wait(80); click($('#sws')); await wait(120); click($('#wsrp')); await wait(30);
  ok('B8P8 repair: the damage row offered, qty filled from it', $('#wrf').value === 'D:DMG-08001' && $('#wrq').value === '2', [$('#wrf').value, $('#wrq').value]);
  sel('#wro .wli', 'RL-B8L'); type($('#wro .wlq'), '2'); type($('#wrk'), '3'); click($('#dyes')); await wait(150);
  ok('B8P9 repair posted (cut): repair 0, ledgers 12, scrap 8 kg', /posted: Cut/.test(toast()) && at('RL-B8S', 'LOC-REPAIR') === 0 && at('RL-B8L', 'LOC-YARD') === 12 && at('SCR-0001', 'LOC-SCRAP') === 8, toast());
  click($('#wsss')); await wait(30); type($('#wsq'), '4.5'); type($('#wsr'), '40');
  ok('B8P10 scrap sale: amount shown', /Tk 180/.test($('#wsh').textContent), $('#wsh').textContent);
  click($('#dyes')); await wait(30);
  ok('B8P11 scrap sale: buyer needed', /buyer is needed/.test($('#derr').textContent));
  type($('#wsbu'), 'Kabir Scrap'); click($('#dyes')); await wait(150);
  ok('B8P12 scrap sale posted: Tk 180, 3.5 kg left', /CAE\/SS\/2026\/001 posted: Tk 180/.test(toast()) && at('SCR-0001', 'LOC-SCRAP') === 3.5, toast());
  click($$('#wsf .chip').find(b => b.getAttribute('data-f') === 'ss')); await wait(10);
  ok('B8P13 filter Scrap sales: one card', $$('#wsl .qcard').length === 1);
  click($('#wsl .qcard')); await wait(20); click($('#dyes')); await wait(20);
  ok('B8P14 cancel needs a reason', /reason is needed/.test($('#derr').textContent));
  type($('#wxr'), 'weighed wrong'); click($('#dyes')); await wait(150);
  ok('B8P15 scrap sale cancelled: scrap back to 8 kg, card shows Cancelled', /cancelled/.test(toast()) && at('SCR-0001', 'LOC-SCRAP') === 8 && /Cancelled/.test($('#wsl').textContent), toast());
  w.chEdit(null, 'Sale'); await wait(150);
  ok('B8P16 new sale challan: Material source = own stock / bought for this order (supplier optional)', $$('#cesrc option').map(o => o.textContent).join('|') === 'Own stock (default)|Bought for this order (not our stock)' && /optional/.test($('#cevd').parentNode.textContent), $$('#cesrc option').map(o => o.textContent));
  dom = makeDom(); w = dom.window; d = w.document; await login('yard@p.com'); await ws();
  ok('B8P17 Yard staff: receive / production / repair, no scrap sale, no prices', !!$('#wsin') && !$('#wsss') && !/Tk /.test($('#wsl').textContent));
  click($('#wsin')); await wait(30);
  ok('B8P18 Yard staff receive: no price / bill fields', !$('#wic') && !$('#wib') && !!$('#wiq'));
  console.log('page-b8', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
