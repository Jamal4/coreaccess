// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 15: HR › Settings — company, bank, taxes, hire defaults, terms text, number series
process.env.GSDIR = process.argv[2];
const { ctx } = require('../h/run.js'), vm = require('vm'), fs = require('fs'), { JSDOM } = require('jsdom');
const html = fs.readFileSync(process.argv[2] + '/Office.html', 'utf8');
const V = s => vm.runInContext(s, ctx);
V(`var PE = oMemEnv_(); OFFICE_ENV_ = PE; OFFICE_CFG_.kdfIters = 3; OFFICE_CFG_.maxPerMin = 1e9;
  var PD = pdfTestDb_(); upgradeQT(PD); PE.clock.db = PD; PE.clock.now = Date.now();
  oSaveLogin_(PE, { email: 'dir@p.com', name: 'Dir user', depts: oDir_(), password: 'GoodPass1' });
  oSaveLogin_(PE, { email: 'ps@p.com', name: 'PS user', depts: { PS: 3, HR: 3 }, password: 'GoodPass1' });
  nextIds(PD, 'Q', 3, new Date());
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
  ctx.__active = 'staff.personal@gmail.com';
  let dom = makeDom(), w = dom.window, d = w.document;
  const $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
  const click = el => el && el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const toast = () => $('#toast').textContent;
  const login = async em => { await wait(30); type($('#em'), em); type($('#pw'), 'GoodPass1'); click($('#go')); await wait(60); };
  const tile = k => $('.tile[data-k="' + k + '"]'), tab = t => click($('#set .chip[data-t="' + t + '"]'));
  const SV = k => V("String((find(PD.rows('Settings'), 'Key', '" + k + "') || {}).Value)");
  const called = [...new Set([...html.matchAll(/(?:call\(|tbCall\('\w+',)'(office\w+)'/g)].map(m => m[1]))], api = V('OFFICE_WEB_API_');
  ok('B15P0 every server call the page makes is on the web list (settings calls included)', called.every(f => api.indexOf(f) >= 0) && ['officeSetGet', 'officeSetSave', 'officeTermSave'].every(f => called.indexOf(f) >= 0), called.filter(f => api.indexOf(f) < 0));
  await login('ps@p.com');
  ok('B15P1 a Head (HR 3) does not get the Settings tile', !tile('settings'), tile('settings') && tile('settings').outerHTML.slice(0, 120));
  dom = makeDom(); w = dom.window; d = w.document; await login('dir@p.com');
  ok('B15P2 Director: Settings tile ready (no SOON)', !!tile('settings') && !tile('settings').querySelector('.soon'), tile('settings') && tile('settings').outerHTML.slice(0, 200));
  click(tile('settings')); await wait(150);
  ok('B15P3 opens on Company: 8 tabs (B19 Depreciation, B21 Email texts), company fields with the office address filled', $$('#set .chip').length === 8 && !!$('#sf_CompanyName') && /Mohammadpur/.test($('#sf_OfficeAddress').value), $('#sel') && $('#sel').textContent.slice(0, 200));
  click($('#ses')); await wait(50); const t0 = toast();
  tab('bank'); await wait(10); const note = /to fill in Settings/.test($('#sel').textContent);
  type($('#sf_BankName'), 'Dutch-Bangla Bank PLC'); click($('#ses')); await wait(200);
  ok('B15P4 nothing typed = "Nothing changed"; bank tab warns about blanks; Bank name saved (1 change) and kept in the sheet', /Nothing changed/.test(t0) && note && /Saved: 1 change/.test(toast()) && SV('BankName') === 'Dutch-Bangla Bank PLC', [t0, note, toast(), SV('BankName'), global.ERRS]);
  tab('tax'); await wait(10); const v0 = $('#sf_VATPct').value; type($('#sf_VATPct'), '150'); click($('#ses')); await wait(200); const e1 = toast();
  $('#sf_VATPct').value = '7.5'; click($('#ses')); await wait(200);
  ok('B15P5 VAT shows 15; 150 refused with the field named; 7.5 saved as 0.075', v0 === '15' && /Check VAT %/.test(e1) && /Saved: 1 change/.test(toast()) && SV('VATPct') === '0.075', [v0, e1, toast(), SV('VATPct')]);
  tab('terms'); await wait(10); const rows = $$('#sel tr.go'); click(rows[0]); await wait(10);
  $('#set2').value = 'Pay within {{PaymentDays}} days {{Bogus}}.'; click($('#dyes')); await wait(200); const e2 = $('#derr').textContent;
  $('#set2').value = 'Pay within {{PaymentDays}} days of the invoice.'; click($('#dyes')); await wait(200);
  ok('B15P6 terms: list of clauses, dialog refuses an unknown {{field}}, saves the wording; the list shows it', rows.length > 0 && /Unknown field/.test(e2) && /saved/.test(toast()) && /Pay within \{\{PaymentDays\}\} days of the invoice/.test($('#sel').textContent), [rows.length, e2, toast()]);
  tab('seq'); await wait(10);
  ok('B15P7 number series: view only, quotes row with last used + next no.', /Next no\./.test($('#sel').textContent) && /CAE\/Q\/\d{4}\/003/.test($('#sel').textContent) && /CAE\/Q\/\d{4}\/004/.test($('#sel').textContent) && !$('#sel input'), $('#sel').textContent.slice(0, 300));
  console.log('page-b15', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/BADINPUT|BADTOKEN/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
