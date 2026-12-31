// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 13: AC › Supplier bills & payments: outgoing cheque / pay order cleared, edit / deactivate a vendor
// B54: Project quote — worker / supervisor lines per man-day / man-hour
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PD.ensureColumn('Quotes', 'PDF'); try { upgradeO7(PD); } catch (e) {}
  PE.clock.db = PD; PE.clock.now = Date.now();
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'dir user', depts: oDir_(), password: 'GoodPass1' });
  PD.insert('Suppliers', [{ SupID: 'SUP-0971', Name: 'Page Steel Ltd', Phone: '0171', Address: 'Tongi', ContactPerson: 'Rahim', Status: 'Active' }]);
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
  V("upgradeMP(PD)");
  await login('dir@p.com');
  const change = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const tile = k => $$('.tile').find(t => t.getAttribute('data-k') === k) ;
  V("PD.insert('Customers',[{CustID:'C54',Name:'Test Client',Status:'Active'}])");
  click(tile('newquote')); await wait(80);
  click($('.qe-type[data-t="Project"]')); await wait(30);
  const el = f => $('#qerows tr[data-r="0"] [data-f="' + f + '"]');
  type(el('desc'), 'worker'); await wait(50);
  const names = w.document.body.textContent;
  ok('P1 "worker" finds scaffolder and helper with the day rate', /Scaffolder/.test(names) && /Helper/.test(names) && /1,500/.test(names));
  w.eval("qeUseItem(0,'MP-SCF')"); await wait(50);
  ok('P2 picked: man-day, 1500, man-day / man-hour first in the list', el('unit').value === 'man-day' && +el('rate').value === 1500 && el('unit').options[0].value === 'man-day' && el('unit').options[1].value === 'man-hour', [el('unit').value, el('rate').value]);
  change(el('unit'), 'man-hour'); await wait(50);
  ok('P3 man-hour gives 150', el('unit').value === 'man-hour' && +el('rate').value === 150, el('rate').value);
  type(el('rate'), '175'); change(el('unit'), 'man-day'); await wait(50);
  ok('P4 a typed rate stays', el('rate').value === '175', el('rate').value);
  w.eval("qeUseItem(0,'MP-SUP')"); await wait(50);
  ok('P5 supervisor: man-day, rate left blank', el('unit').value === 'man-day' && el('rate').value === '', el('rate').value);
  console.log('page-b54 ' + pass + '/' + (pass + fail));
  process.exit(fail ? 1 : 0);
})();
