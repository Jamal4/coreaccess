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
  var PMADE = 0, PAMT = []; QF5_STUB_ = { make: function (d, w, n) { PAMT.push(w + ':' + OTR_OPT_.amounts + ':' + OTR_OPT_.partners); return { url: 'https://drive.google.com/file/d/PG' + (++PMADE) + 'abcdefghijklmnopqrstuv/view', file: 'x.pdf', placeholders: 0 }; } };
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
      w.open = () => null; w.HTMLElement.prototype.scrollIntoView = function () {};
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
  await login('sales@p.com');
  ok('TRP1 Track record tile ready', tile('track') && !tile('track').querySelector('.soon'));
  click(tile('track')); await wait(80);
  ok('TRP2 list: the contract shows by itself, count line, PDF + partner buttons', /CAE\/J\/2026\/701/.test($('#rlist').textContent) && /1 of ours · 0 partner/.test($('#rcnt').textContent) && !!$('#rpdf') && !!$('#radd'), $('#rcnt').textContent);
  click($('#radd')); await wait(40);
  type($('#rc'), 'PG Land Authority'); type($('#rj'), 'PG Marina'); type($('#ry0'), '2021'); type($('#ry1'), '2019'); click($('#dyes')); await wait(60);
  ok('TRP3 end before start refused in the form', /before the start/.test($('#derr').textContent) && V("PD.hasTab('TrackRecord')") === false);
  type($('#ry1'), '2023'); type($('#ra'), '1,500,000'); $('#rcu').value = 'SGD'; click($('#dyes')); await wait(120);
  ok('TRP4 partner project saved + listed', /Saved/.test(toast()) && /PG Marina/.test($('#rlist').textContent) && /SGD/.test($('#rlist').textContent) && V("String(find(PD.rows('TrackRecord'),'Project','PG Marina').Amount)") === '1500000', toast());
  const ci = $$('#rlist .qcard').findIndex(b => /701/.test(b.textContent)); click($$('#rlist .qcard')[ci]); await wait(40);
  ok('TRP5 own row dialog: auto values as grey placeholders, Auto status', $('#rc').value === '' && $('#rc').placeholder !== '' && $('#rst').value === '' && !$('#rdel'));
  type($('#rs'), 'Facade scaffold 3,000 m²'); click($('#rh')); click($('#dyes')); await wait(120);
  ok('TRP6 override + hide saved; hidden chip shows it', V("find(PD.rows('TrackRecord'),'JobNo','CAE/J/2026/701').Hide") === 'Yes' && /1 hidden/.test($('#rcnt').textContent), $('#rcnt').textContent);
  click($('#rpdf')); await wait(40);
  ok('TRP7 PDF dialog: partner + amounts boxes (money login)', !!$('#rpp') && !!$('#rpa') && /1 project/.test($('#dlg').textContent));
  click($('#rpa')); click($('#dyes')); await wait(120);
  ok('TRP8 PDF made with amounts + partners', V("PAMT.join(',')") === 'Track:true:true' && !$('#dlg'), V("PAMT.join(',')"));
  { // B6: track record PDF = download, the extra tab closes itself
    const pop = () => { const t = { href: '', shut: false, close() { t.shut = true; } }; Object.defineProperty(t, 'location', { value: { set href(v) { t.href = v; }, get href() { return t.href; } } }); return t; };
    const P = pop(); w.open = () => P; w.DOC_DL_CLOSE = 40; click($('#rpdf')); await wait(40); click($('#dyes')); await wait(150);
    ok('B6e track record PDF: download, tab closed, toast', /^https:\/\/drive\.google\.com\/uc\?export=download&id=/.test(P.href) && P.shut && /Downloads/.test(toast()), [P.href, P.shut, toast()]);
    w.open = () => null; V('PAMT.length = 1'); }
  click($('.chip[data-f="hidden"]')); await wait(20); click($$('#rlist .qcard')[0]); await wait(40); click($('#rdel')); await wait(120);
  ok('TRP9 back to auto', /automatic values/.test(toast()) && /0 hidden|· 0 completed|1 of ours/.test($('#rcnt').textContent) && !/hidden$/.test($('#rcnt').textContent), [toast(), $('#rcnt').textContent]);
  dom = makeDom(); w = dom.window; d = w.document;
  await login('view@p.com'); click(tile('track')); await wait(100);
  ok('TRP10 SC View: list + PDF, no add / edit', !!$('#rpdf') && !$('#radd') && (click($$('#rlist .qcard')[0]), !$('#dlg')));
  dom = makeDom(); w = dom.window; d = w.document; await login('yard@p.com');
  ok('TRP11 Yard: no track tile', !tile('track'));
  console.log('page-tr', pass + '/' + (pass + fail), (global.ERRS || []).filter(e => !/NOACCESS|STALE|BADINPUT/.test(e)).join(' ; '));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack); process.exit(2); });
