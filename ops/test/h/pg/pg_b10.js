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
  ['dir@p.com|D', 'pr@p.com|PR2', 'yview@p.com|YW1', 'yard@p.com|YW2'].forEach(function (x) { var p = x.split('|'), a = p[1] === 'D' ? oDir_() : p[1] === 'PR2' ? { PR: 2 } : p[1] === 'YW1' ? { YW: 1 } : { YW: 2, PS: 1 };
    oSaveLogin_(PE, { email: p[0], name: p[0].split('@')[0] + ' user', depts: a, password: 'GoodPass1' }); });
  var PMADE = 0; QF5_STUB_ = { make: function (d, w, n) { PDF_SPECS[w](d, n); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
  var PSENT = []; QF3_STUB_ = { mail: { aliases: function () { return []; }, me: function () { return 'ops@test'; }, user: function () { return ''; }, name: function () { return 'x.pdf'; }, blob: function (u) { return { url: u }; }, send: function (to) { PSENT.push(to); } } };
  PD.insert('Suppliers', [{ SupID: 'SUP-0901', Name: 'Pipe Ltd', Email: 'p@pipe.test', Status: 'Active' }, { SupID: 'SUP-0902', Name: 'Tube Co', Email: 't@tube.test', Status: 'Active' }]);`);
let calls = [], TT0 = '';
function makeDom() {
  const dom = new JSDOM(html.replace(/<script>/, '<script>window.__ok=1;'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://x.test/exec',
    beforeParse(w) {
      w.google = { script: { get run() { let ok = () => {}, fail = () => {};
        const p = new Proxy({}, { get(_, k) {
          if (k === 'withSuccessHandler') return f => { ok = f; return p; };
          if (k === 'withFailureHandler') return f => { fail = f; return p; };
          return (...args) => { calls.push(k); (global.ARGS = global.ARGS || {})[k] = JSON.stringify(args); setTimeout(() => {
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
  const sel = (el, v) => { el = typeof el === 'string' ? $(el) : el; el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const at = (c, l) => V(`Math.round(((oStQty_(PD)['${c}'] || {})['${l}'] || 0) * 1000) / 1000`);
  const btn = t => $$('#dlg button, .dlg button, button').find(b => b.textContent.trim() === t);
  await login('pr@p.com');
  ok('B10P1 PR staff: tile ready (no SOON), opens the list: empty, New PO + New RFQ', !!tile('pos') && !tile('pos').querySelector('.soon'), tile('pos') && tile('pos').outerHTML.slice(0, 200));
  click(tile('pos')); await wait(150);
  ok('B10P1b list empty, actions shown, tabs PO / RFQ', /No purchase orders yet/.test($('#pol').textContent) && !!$('#ponp') && !!$('#ponr') && $$('#potb .chip').length === 2, $('#pol').textContent);
  click($('#ponp')); await wait(30);
  sel('#pes', 'SUP-0001'); const r0 = $$('#pel .po-ln')[0]; sel(r0.querySelector('.pli'), 'TC-TUBE-3'); type(r0.querySelector('.plq'), '10'); type(r0.querySelector('.plr'), '900');
  click($('#pela')); await wait(5); const r1 = $$('#pel .po-ln')[1]; r1._old = { nm: 'Transport to yard', sz: '' }; /* B52 r6: saved free text */ type(r1.querySelector('.pld'), 'Transport to yard'); type(r1.querySelector('.plu'), 'trip'); type(r1.querySelector('.plq'), '1'); type(r1.querySelector('.plr'), '2000');
  ok('B10P2 new PO form: item fills description + unit; total line Tk 11,000 + VAT 15%', r0.querySelector('.pld').value.length > 0 && r0.querySelector('.plu').value === 'pc' && /11,000\.00 \+ VAT Tk 1,650\.00 = Tk 12,650\.00/.test($('#petot').textContent), [r0.querySelector('.plu').value, $('#petot').textContent]);
  click($('#dyes')); await wait(150);
  const PN = V("PD.rows('POs').filter(function (p) { return p.SupID === 'SUP-0001' && p.Status === 'Draft'; }).map(function (p) { return p.PONo; }).slice(-1)[0] || ''");
  ok('B10P3 saved as a draft; its view opens with 2 lines + Edit / Mark sent / Receive', /saved as a draft/.test(toast()) && /CAE\/PO\/2026\/\d{3}/.test(PN) && !!$('#pve') && !!$('#pvs') && !!$('#pvr') && $$('#dlg .ltab tbody tr').length === 2, [toast(), PN]);
  click($('#pvs')); await wait(150);
  ok('B10P4 mark sent -> Sent; no Edit now', /marked sent/.test(toast()) && V(`must(PD, 'POs', 'PONo', '${PN}').Status`) === 'Sent' && !$('#pve'), toast());
  click($('#pvr')); await wait(30);
  ok('B10P5 receive form: one stock line, the rest (10) filled in', $$('[id^="prq"]').length === 1 && $('#prq0').value === '10');
  const y0 = at('TC-TUBE-3', 'LOC-YARD'); type($('#prq0'), '4'); click($('#dyes')); await wait(150);
  ok('B10P6 received 4: Part received, yard +4, view shows received 4', /Part received/.test(toast()) && at('TC-TUBE-3', 'LOC-YARD') - y0 === 4 && /Part received/.test($('.meta').textContent), toast());
  click($('#pvb')); await wait(30);
  ok('B10P7 supplier bill form: amount = received 4 x 900 + transport 2,000 = 5,600; VAT 840', $('#pba').value === '5600' && $('#pbv').value === '840', [$('#pba').value, $('#pbv').value]);
  type($('#pbi'), 'INV-55'); click($('#dyes')); await wait(200);
  ok('B10P8 bill recorded against the PO (Bills row with PONo), listed in the view', /recorded for/.test(toast()) && V(`PD.rows('Bills').filter(function (b) { return b.PONo === '${PN}' && b.SupplierInvNo === 'INV-55'; }).length`) === 1 && /INV-55/.test($('#dlg') ? $('#dlg').textContent : d.body.textContent), toast());
  click($('#pvp')); await wait(150);
  ok('B10P9 PO PDF made (no pop-up in the test: toast)', calls.indexOf('officePoPdf') >= 0 && /pop-ups|PDF/.test(toast()), toast());
  w.closeDlg(); click($$('#potb .chip')[1]); await wait(20); click($('#ponr')); await wait(30);
  $$('#rfs input').forEach(i => { if (['SUP-0901', 'SUP-0902'].indexOf(i.value) >= 0) i.checked = true; });
  const q0 = $$('#rfl .po-ln')[0]; sel(q0.querySelector('.pli'), 'RL-STD-20'); type(q0.querySelector('.plq'), '20'); click($('#dyes')); await wait(150);
  const RN = V("(PD.rows('RFQs').slice(-1)[0] || {}).RFQNo || ''");
  ok('B10P10 RFQ saved (2 suppliers), its view: price table with a column per supplier; Pick + make PO greyed until prices (B27)', /CAE\/RFQ\/2026\/001/.test(RN) && /saved/.test(toast()) && $$('#dlg .ltab thead th').length === 5 && !!$('#rvq') && !$('#rva') && /No supplier prices yet/.test(($('[data-gdid="rva"]') || {}).title || '') && !!$('#rvm'), [RN, toast()]);
  click($('#rvq')); await wait(30); sel('#rqs', 'SUP-0901'); await wait(20); type($('#rqr0'), '1500'); click($('#dyes')); await wait(150);
  click($('#rvq')); await wait(30); sel('#rqs', 'SUP-0902'); await wait(20); type($('#rqr0'), '1400'); type($('#rqf'), 'TQ-9'); click($('#dyes')); await wait(150);
  ok('B10P11 prices from both: the cheaper (1,400) in bold, ref shown', /Prices saved for Tube Co/.test(toast()) && $$('#dlg .ltab tbody b').map(b => b.textContent).join() === '1,400.00' && /TQ-9/.test(d.body.textContent), [toast(), $$('#dlg .ltab tbody td').map(t => t.textContent)]);
  click($('#rvm')); await wait(30); click($('#dyes')); await wait(200);
  ok('B10P12 RFQ emailed: one per supplier (stubbed mail), Sent', /emailed to Pipe Ltd, Tube Co/.test(toast()) && V('PSENT.join()') === 'p@pipe.test,t@tube.test' && V(`must(PD, 'RFQs', 'RFQNo', '${RN}').Status`) === 'Sent', toast());
  click($('#rva')); await wait(30);
  ok('B10P13 pick: the cheapest (Tube Co) picked by default', $('#raw0').value === 'SUP-0902', $('#raw0').value);
  click($('#dyes')); await wait(200);
  const AN = V(`must(PD, 'RFQs', 'RFQNo', '${RN}').POs`);
  ok('B10P14 1 draft PO made from the RFQ at 1,400; its view opens; RFQ Awarded', /1 draft PO made/.test(toast()) && V(`must(PD, 'RFQs', 'RFQNo', '${RN}').Status`) === 'Awarded' && V(`PD.rows('POLines').filter(function (l) { return l.PONo === '${AN}'; })[0].Rate`) === 1400 && /From RFQ/.test(d.body.textContent), [toast(), AN]);
  dom = makeDom(); w = dom.window; d = w.document; await login('yview@p.com');
  ok('B10P15 Yard View: the tile shows (other department view)', !!tile('pos'));
  click(tile('pos')); await wait(150);
  ok('B10P16 Yard View: list without prices, no New PO / RFQ', $$('#pol tr.go').length >= 2 && !/Tk /.test($('#pol').textContent) && !$('#ponp'), $('#pol').textContent.slice(0, 200));
  click($$('#pol tr.go').find(c => c.getAttribute('data-k') === PN)); await wait(30);
  ok('B10P17 Yard View PO: no rate columns, no PDF / receive / bill buttons', !/Rate/.test($('#dlg .ltab thead').textContent) && !$('#pvp') && !$('#pvr') && !$('#pvb'));
  dom = makeDom(); w = dom.window; d = w.document; await login('dir@p.com'); click(tile('pos')); await wait(150);
  click($$('#pol tr.go').find(c => c.getAttribute('data-k') === AN)); await wait(30); click($('#pvx')); await wait(30); click($('#dyes')); await wait(20);
  ok('B10P18 cancel needs a reason', /Give a reason/.test($('#derr').textContent));
  type($('#pxr'), 'Bought elsewhere'); click($('#dyes')); await wait(150);
  ok('B10P19 the draft PO cancelled', /cancelled/.test(toast()) && V(`must(PD, 'POs', 'PONo', '${AN}').Status`) === 'Cancelled', toast());
  console.log('page-b10', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
