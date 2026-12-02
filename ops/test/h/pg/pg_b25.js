// Batch 25: one shared searchable picker for every dropdown (type to filter, keyboard pick, same value posted, M13 arrows)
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
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const items = () => $$('.pk-l button').map(b => b.textContent);
  const tile = k => $('.tile[data-k="' + k + '"]');
  const H = require('fs').readFileSync(process.argv[2] + '/Office.html', 'utf8');
  ok('B25P1 one picker for all dropdowns: no Find box + select pairs left (acFind gone), selects are only the value store (no native drop-down)', !/acFind|'search'\)\+chSel/.test(H) && /select\{pointer-events:none\}/.test(H) && /function pkOpen\(/.test(H));
  await wait(30); type($('#em'), 'pr@p.com'); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60);
  click(tile('pos')); await wait(150); click($('#ponp')); await wait(30);
  const S = $('#pes'); let ch = 0, last = []; S.addEventListener('change', () => ch++); w.poLast = function (s) { last.push(s); };
  key(S, 'ArrowDown'); key(S, 'ArrowDown');
  ok('B25P2 M13: arrow keys on New PO › Supplier open the picker, nothing picked, no change, no last-PO fill', !!$('.pk-pop') && S.value === '' && ch === 0 && last.length === 0, [S.value, ch, last]);
  ok('B25P3 the list shows every option of the dropdown', items().length === S.options.length && items().some(t => /Tube Co/.test(t)), items());
  type($('.pk-q'), 'tube'); ok('B25P4 type any part of the name: tube -> Tube Co only', items().length === 1 && /Tube Co · SUP-0902/.test(items()[0]), items());
  type($('.pk-q'), '0901'); ok('B25P5 type part of the code: 0901 -> Pipe Ltd', items().length === 1 && /Pipe Ltd/.test(items()[0]), items());
  type($('.pk-q'), 'co tube'); ok('B25P6 any word order', items().length === 1 && /Tube Co/.test(items()[0]), items());
  key($('.pk-q'), 'Enter');
  ok('B25P7 Enter picks: value set, one change, last-PO fill once, picker closed, focus back on the dropdown', S.value === 'SUP-0902' && ch === 1 && last.join() === 'SUP-0902' && !$('.pk-pop') && d.activeElement === S, [S.value, ch, last, d.activeElement && d.activeElement.id]);
  key(S, 'p'); ok('B25P8 a letter on the dropdown opens the picker with it typed', !!$('.pk-pop') && $('.pk-q').value === 'p', $('.pk-q') && $('.pk-q').value);
  key($('.pk-q'), 'Escape'); ok('B25P9 Esc closes, value kept, no change', !$('.pk-pop') && S.value === 'SUP-0902' && ch === 1);
  click(S.closest('label').querySelector('span')); ok('B25P10 click / tap on the dropdown (or its label) opens the picker', !!$('.pk-pop'));
  type($('.pk-q'), ''); key($('.pk-q'), 'ArrowDown'); const on = $('.pk-l button.on');
  ok('B25P11 Up / Down move the mark (skips nothing pickable)', !!on && on.textContent !== items()[S.selectedIndex], on && on.textContent);
  const pipe = $$('.pk-l button').find(b => /Pipe Ltd/.test(b.textContent)); click(pipe);
  ok('B25P12 click an option picks it', S.value === 'SUP-0901' && ch === 2 && !$('.pk-pop'), [S.value, ch]);
  click(S); click(d.body); ok('B25P13 a click elsewhere closes it, nothing changed', !$('.pk-pop') && S.value === 'SUP-0901' && ch === 2);
  S.disabled = true; key(S, 'ArrowDown'); click(S); ok('B25P14 a disabled dropdown does not open', !$('.pk-pop')); S.disabled = false;
  const r0 = $$('#pel .po-ln')[0], li = r0.querySelector('.pli'); key(li, 'Enter'); type($('.pk-q'), 'tube'); key($('.pk-q'), 'Enter');
  ok('B25P15 line item dropdown: same picker, item fills description + unit', li.value === 'TC-TUBE-3' && r0.querySelector('.plu').value === 'pc', [li.value, r0.querySelector('.plu').value]);
  type(r0.querySelector('.plq'), '2'); type(r0.querySelector('.plr'), '900'); calls = []; global.ARGS = {}; click($('#dyes')); await wait(150);
  const sv = Object.keys(global.ARGS).filter(k => /SUP-0901/.test(global.ARGS[k]) && /TC-TUBE-3/.test(global.ARGS[k]));
  ok('B25P16 the save posts the picked values (same as before: supplier ID + item code)', sv.length === 1 && V("PD.rows('POs').filter(function (p) { return p.SupID === 'SUP-0901'; }).length") === 1, [calls, sv]);
  ok('B25P17 no server errors', !(global.ERRS || []).length, global.ERRS);
  console.log('page-b25 ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();
