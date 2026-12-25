// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// B52: unit weight, rate per piece / kg, Item = name + Specification; new specification goes to inventory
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
  const db = s => JSON.parse(V('JSON.stringify(' + s + ')'));
  V("['Quotes','QuoteLines'].forEach(function(t){uiDelRows_(PD,t,PD.rows(t).slice())})");
  await login('dir@p.com');
  const tok = V("officeLogin('dir@p.com','GoodPass1',false).token"); ctx.__t = tok;
  const srv = (f, o) => { ctx.__o = JSON.parse(JSON.stringify(o === undefined ? null : o)); return JSON.parse(V('JSON.stringify(' + f + ')')); };
  const sel = (id, v) => { const e = $('#' + id); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true })); };
  V(`PD.insert('Items', [{ ItemCode: 'TC-0901', Name: 'MS tube', Category: 'Tube & coupler', Size: 'Ø48.3 × 3 × 3000 mm', Unit: 'pc', WeightKg: 10.2, SalePrice: 1500, ForSale: 'Yes', ForHire: 'Yes', Status: 'Active' },
    { ItemCode: 'TC-0902', Name: 'MS tube', Category: 'Tube & coupler', Size: 'Ø48.3 × 3 × 6000 mm', Unit: 'pc', WeightKg: 20.4, SalePrice: 3000, ForSale: 'Yes', ForHire: 'Yes', Status: 'Active' },
    { ItemCode: 'RL-0903', Name: 'Jack base', Category: 'Ringlock', Size: 'Ø34 mm', Unit: 'pc', ForSale: 'Yes', ForHire: 'Yes', Status: 'Active' }])`);
  const change = e => e.dispatchEvent(new w.Event('change', { bubbles: true }));
  const cid = db("PD.rows('Customers')[0].CustID"), site = srv("officeSiteAdd(__t, __o)", { cust: cid, project: 'B52 tower', address: 'Tongi' });
  w.viewQuoteEdit(''); await wait(150);
  w.QE.q.type = 'Sale'; w.QE.q.cust = cid; w.QE.q.site = site.id; w.QE.q.lines = [w.qeLine()]; w.qeDraw();
  const row = i => $('#qerows tr[data-r="' + i + '"]'), f = (i, k) => row(i).querySelector('[data-f="' + k + '"]');
  ok('P1 Sale quote: Item / Specification / weight columns, no Rate per', /Item.*Specification.*Unit wt.*Total wt.*Unit.*Rate.*Amount/.test($('.qe-tab thead').textContent) && !/Rate per/.test($('.qe-tab thead').textContent) && !f(0, 'by'));
  f(0, 'desc').focus(); type(f(0, 'desc'), 'MS tube');
  ok('P2 the item list shows a name once', $$('#qepick .op').filter(o => /^MS tube\d/.test(o.textContent)).length === 1, $('#qepick') && $('#qepick').textContent);
  click($$('#qepick .op').filter(o => /2 specifications/.test(o.textContent))[0]);
  ok('P3 several specifications: none pre-filled, list + tube choices offered', f(0, 'size').value === '' && f(0, 'kg').value === '' && !!$('#qepick [data-k="d"]') && $$('#qepick .op').length === 2, f(0, 'size').value);
  click($$('#qepick .op')[1]);
  ok('P4 a saved specification fills weight and rate', f(0, 'kg').value === '20.4' && f(0, 'rate').value === '3000' && w.QE.q.lines[0].code === 'TC-0902', w.QE.q.lines[0]);
  f(0, 'size').focus(); type(f(0, 'size'), '');
  const chip = (k, v) => click($('#qepick [data-k="' + k + '"][data-v="' + v + '"]'));
  chip('d', '48.6'); chip('t', '2.9'); chip('l', '4000');
  ok('P5 dia / thickness / length write the specification; old defaults cleared', f(0, 'size').value === 'Ø48.6×2.9mm×4.0m' && f(0, 'kg').value === '' && f(0, 'rate').value === '', [f(0, 'size').value, f(0, 'kg').value, f(0, 'rate').value]);
  w.QE.q.date = w.QE.q.date || w.QE.d.today;
  ok('P6 a specification not in inventory is refused until added', /specification \(pick from the list or press Add\)/.test(w.qeCheck().e.join()), w.qeCheck().e);
  type(f(0, 'kg'), '13.1'); f(0, 'size').focus(); type(f(0, 'size'), f(0, 'size').value);
  click($$('#qepick .op').filter(o => /\+ Add specification/.test(o.textContent))[0]); await wait(80);
  const nm0 = $('#itn') && $('#itn').readOnly && $('#itn').value, sz0 = $('#its') && $('#its').value; click($('#ityes')); await wait(120);
  ok('P6b Add: same name, the typed specification, saved to inventory and put on the line', nm0 === 'MS tube' && sz0 === 'Ø48.6×2.9mm×4.0m' && !$('#itadd') && w.QE.q.lines[0].code !== 'TC-0902' && !/specification/.test(w.qeCheck().e.join()), [$('#iterr') && $('#iterr').textContent, !!$('#itadd'), w.QE.q.lines[0].code, w.qeCheck().e, (global.ERRS||[]).slice(-2)]);
  type(f(0, 'qty'), '10'); type(f(0, 'kg'), '13.1'); type(f(0, 'unit'), 'kg'); type(f(0, 'rate'), '120');
  ok('P7 per kg: total wt and amount', row(0).querySelector('[data-tw]').textContent === '131' && /15,?720/.test(row(0).querySelector('[data-am]').textContent), [row(0).querySelector('[data-tw]').textContent, row(0).querySelector('[data-am]').textContent]);
  w.qeAddRow(); w.qeUseItem(1, 'RL-0903'); type(f(1, 'qty'), '50'); type(f(1, 'kg'), '3.75'); type(f(1, 'rate'), '400');
  w.qeSave(false); await wait(400);
  const q = db("PD.rows('Quotes').slice(-1)[0]"), L = db("PD.rows('QuoteLines').filter(function(l){return l.QuoteNo==='" + q.QuoteNo + "'}).map(function(l){var o={};Object.keys(l).forEach(function(k){o[k]=l[k]});o.Amount=lineAmt(l);return o})");
  ok('P8 saved: weights, rate basis, amounts', L.length === 2 && L[0].RateBy === 'kg' && +L[0].WeightKg === 13.1 && +L[0].Amount === 15720 && L[1].RateBy === 'pc' && +L[1].Amount === 20000, [L, $('#qeerr') && $('#qeerr').textContent]);
  const nw = db("PD.rows('Items').filter(function(x){return x.Size==='Ø48.6×2.9mm×4.0m'})");
  ok('P9 the added specification is in inventory once, with the weight, and the line is on it', nw.length === 1 && nw[0].Name === 'MS tube' && +nw[0].WeightKg === 13.1 && L[0].ItemCode === nw[0].ItemCode, nw);
  ok('P10 an unchanged item is left alone', db("find(PD.rows('Items'),'ItemCode','RL-0903')").WeightKg === undefined || db("find(PD.rows('Items'),'ItemCode','RL-0903')").WeightKg === '');
  const spec = JSON.stringify(db("oQePdfGrid_(PD,'" + q.QuoteNo + "',PDF_SPECS.Quote(PD,'" + q.QuoteNo + "'))"));
  ok('P11 PDF: Specification, unit / total weight, no Per, unit kg, total weight', /"Specification"/.test(spec) && /Unit wt/.test(spec) && !/"Per"/.test(spec) && /"kg"/.test(spec) && /318\.5 kg/.test(spec), spec.slice(0, 200));
  w.viewQuote(q.QuoteNo); await wait(200);
  ok('P12 the quote screen shows weights', /Total weight:\s*318\.5 kg/.test(d.body.textContent) && $$('.ltab td.un').map(e => e.textContent).join() === 'kg,pc');
  w.viewQuoteEdit(q.QuoteNo); await wait(200);
  ok('P13 reopened: the line keeps its values', f(0, 'kg').value === '13.1' && f(0, 'unit').value === 'kg' && w.QE.q.lines[0].unit === 'pc' && f(0, 'rate').value === '120');
  const lg = srv("officeItemSave(__t, __o)", { code: '', cls: 'TC', nonce: 'b52nonce0001', name: 'Metal deck', cat: 'Tube & coupler', size: '1.2 mm thk', sizeFree: true, unit: 'pc', kg: 9.5, reorder: '', status: 'Active', tracked: 'No', isSet: 'No', forHire: 'Yes', forSale: 'Yes', hire: '', sale: '', repl: '', repair: '', hireKg: 5, saleKg: 150 });
  const md = db("find(PD.rows('Items'),'ItemCode','" + lg.code + "')");
  ok('P14 inventory takes a typed specification and per kg rates', md.Size === '1.2mmthk' && +md.SaleRateKg === 150 && +md.HireRateKgMonth === 5, md);
  V("PD.insert('Items', [{ ItemCode: 'TC-0904', Name: 'GI tube', Category: 'Tube & coupler', Size: '3000 mm', Unit: 'pc', WeightKg: 9, SalePrice: 900, ForSale: 'Yes', ForHire: 'Yes', Status: 'Active' }])");
  const n0 = db("PD.rows('Items').length");
  w.viewQuoteEdit(''); await wait(150);
  w.QE.q.type = 'Sale'; w.QE.q.cust = cid; w.QE.q.site = site.id; w.QE.q.lines = [w.qeLine()]; w.qeDraw();
  w.qeUseItem(0, 'TC-0904');
  ok('P15 a saved 3000 mm tube reads Ø48 × 3m and passes', f(0, 'size').value === 'Ø48×3.0m' && !/specification/.test(w.qeCheck().e.join()) && f(0, 'kg').value === '9', f(0, 'size').value);
  type(f(0, 'qty'), '2'); w.qeSave(false); await wait(400);
  const l2 = db("PD.rows('QuoteLines').slice(-1)[0]");
  ok('P16 saved on the same stock item, printed in metres, no new item', l2.ItemCode === 'TC-0904' && l2.SizeText === 'Ø48×3.0m' && db("PD.rows('Items').length") === n0, [l2.ItemCode, l2.SizeText]);
  const same = (a, b) => V("oKgKey_('Base plate','Other','" + a + "')") === V("oKgKey_('Base plate','Other','" + b + "')") && w.qeKey(null, a) === w.qeKey(null, b);
  ok('P17 equal measures match, different ones do not (server = page)', same('3000mm', '3 m') && same('300 cm x 2 m', '3m × 2000mm') && same('2"', '50.8 mm') && [['3m', '3mm'], ['2 m2', '2000mm2']].every(([a, b]) => V("oKgKey_('Base plate','Other','" + a + "')") !== V("oKgKey_('Base plate','Other','" + b + "')") && w.qeKey(null, a) !== w.qeKey(null, b)) && V("oKgKey_('GI tube','Tube & coupler','300cm')") === V("oKgKey_('GI tube','Tube & coupler','3000 mm')") && w.qeKey({ name: 'GI tube', cat: 'Tube & coupler' }, '300cm') === w.qeKey({ name: 'GI tube', cat: 'Tube & coupler' }, '3m'));
  let dup = ''; try { srv("officeItemSave(__t, __o)", { code: '', cls: 'TC', nonce: 'b52nonce0002', name: 'GI tube', cat: 'Tube & coupler', size: '3m', sizeFree: true, unit: 'pc', kg: '', reorder: '', status: 'Active', tracked: 'No', isSet: 'No', forHire: 'Yes', forSale: 'Yes' }); } catch (e) { dup = e.message; }
  ok('P18 inventory refuses the same measure written another way', /TC-0904 already has it/.test(dup), dup);
  ok('P19 2m and 2000mm become 2.0m; a mistyped size is named', w.qeSpecStd({ name: 'Plank', cat: 'Ringlock' }, '2m').v === '2.0m' && w.qeSpecStd({ name: 'Plank', cat: 'Ringlock' }, '2000 mm').v === '2.0m' && /two dots/.test(w.qeSpecStd({ name: 'Plank', cat: 'Ringlock' }, '2..0m').e));
  w.viewQuoteEdit(''); await wait(200);
  w.QE.q.type = 'Sale'; w.QE.q.cust = cid; w.QE.q.site = site.id; w.QE.q.lines = [w.qeLine()]; w.qeDraw(); w.qeUseItem(0, 'RL-0903'); type(f(0, 'qty'), '1'); type(f(0, 'rate'), '10');
  f(0, 'size').focus(); type(f(0, 'size'), '2..0m'); change(f(0, 'size'));
  const bad = w.qeCheck().e.join();
  type(f(0, 'size'), '2000 mm'); change(f(0, 'size'));
  ok('P20 save is blocked for a mistyped size; a good one is rewritten in the box', /two dots/.test(bad) && !/two dots/.test(w.qeCheck().e.join()) && f(0, 'size').value === '2.0m', [bad, f(0, 'size').value]);
  w.viewQuoteEdit(''); await wait(200);
  w.QE.q.type = 'Sale'; w.QE.q.cust = cid; w.QE.q.site = site.id; w.QE.q.lines = [w.qeLine()]; w.qeDraw();
  type(f(0, 'desc'), 'Scrap steel'); type(f(0, 'qty'), '1');
  ok('P20b free text is refused: pick from the list or Add', /description \(pick from the list or press Add\)/.test(w.qeCheck().e.join()), w.qeCheck().e);
  f(0, 'desc').focus(); type(f(0, 'desc'), 'Scrap steels'); click($$('#qepick .op').filter(o => /\+ Add/.test(o.textContent))[0]); await wait(80);
  sel('itc', 'Ringlock'); sel('itu', 'kg'); click($('#ityes')); await wait(120);
  ok('P20c Add from the description puts the new item on the line', !$('#itadd') && f(0, 'desc').value === 'Scrap steels' && !!w.QE.q.lines[0].code, [w.QE.q.lines[0], $('#iterr') && $('#iterr').textContent]);
  const a1 = srv("officeItemAdd(__t, __o)", { name: ' scrap STEEL ', size: '', cat: 'Ringlock', unit: 'kg' }), a3 = srv("officeItemAdd(__t, __o)", { name: 'Jack  Bases', size: 'Ø 34 mm', cat: 'Ringlock', unit: 'pc' });
  ok('P20d Add never doubles: case, spaces, singular / plural', a1.again === true && a1.code === w.QE.q.lines[0].code && a3.again === true && a3.code === 'RL-0903', [a1, a3]);
  ok('P20e plural rule is the same on both sides; brass and glass stay', ['Pipes', 'pipe', 'Brass clips', 'Glass', 'Glasses', 'Boxes', 'Braces', 'Assemblies'].every(v => w.qeNm(v) === V("oKgNm_('" + v + "')")) && w.qeNm('Pipes') === w.qeNm('pipe') && w.qeNm('Glasses') === w.qeNm('glass') && w.qeNm('Brass') === 'brass', ['Brass clips', 'Boxes'].map(w.qeNm));
  let dd = ''; try { srv("officeItemSave(__t, __o)", { code: '', cls: 'RL', nonce: 'b52nonce0003', name: 'Scrap Steel', cat: 'Ringlock', size: '', unit: 'kg', kg: '', reorder: '', status: 'Active', tracked: 'No', isSet: 'No', forHire: 'No', forSale: 'Yes' }); } catch (e) { dd = e.message; }
  ok('P20f inventory form refuses the same name with no specification', /already this item/.test(dd), dd);
  type(f(0, 'qty'), '100'); type(f(0, 'unit'), 'kg'); type(f(0, 'rate'), '50');
  const need = w.qeCheck().e.join(); w.qeSave(false); await wait(400);
  const l3 = db("PD.rows('QuoteLines').slice(-1)[0]");
  ok('P21 goods counted in kg need no unit weight: qty x rate, unit kg', !/unit weight/.test(need) && l3.Unit === 'kg' && V("lineAmt(PD.rows('QuoteLines').slice(-1)[0])") === 5000, [need, l3]);
  ok('P22 small decimals survive, a size given twice is refused (server = page)', V("oKgStd_('100.4mm').v") === '0.1004m' && w.qeStd('100.4mm').v === '0.1004m' && V("oKgSpec_('MS tube','Tube & coupler','Ø48×3mm×2m×3m').e") === 'a size is given twice' && w.qeSpecStd({ name: 'MS tube', cat: 'Tube & coupler' }, 'Ø48×3mm×2m×3m').e === 'a size is given twice');
  console.log('page-b52 ' + pass + '/' + (pass + fail)); if (global.ERRS) console.log(global.ERRS.slice(0, 5)); process.exit(fail ? 1 : 0);
})();
