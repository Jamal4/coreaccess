// jsdom page wired to the REAL server (all 15 .gs in a vm): node pg.js <dir with .gs + Office.html>
// Batch 13: AC › Supplier bills & payments: outgoing cheque / pay order cleared, edit / deactivate a vendor
// B50: split addresses + country + several contacts, through the real page and server (customer, project, vendor)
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
  const card = (g, i) => d.querySelector('#b50 [data-b50="' + g + '"][data-i="' + i + '"]');
  const set = (g, i, o) => Object.keys(o).forEach(k => { const f = card(g, i).querySelector('[data-k="' + k + '"]'); if (f.type === 'checkbox' || f.type === 'radio') f.checked = o[k]; else f.value = o[k]; });
  const cu = () => db("PD.rows('Customers').filter(function(c){return c.Name==='Fifty Builders'})[0]");
  await login('dir@p.com');
  w.custDlg(null); $('#fn').value = 'Fifty Builders';
  set('a', 0, { house: 'House 12', road: 'Road 5', area: 'Banani', district: 'Dhaka', postcode: '1213' });
  set('c', 0, { name: 'Karim', title: 'PM', mobile: '01755123123', email: 'karim@fifty.test' });
  click($('#b50 [data-add="c"]')); set('c', 1, { name: 'Sumi', mobile: '01855123123' });
  ok('P1 a second card keeps what was typed in the first', card('c', 0).querySelector('[data-k="name"]').value === 'Karim');
  { const e = $('#b50 [data-def="c"]'); e.value = '0'; e.dispatchEvent(new w.Event('change', { bubbles: true })); } /* B51: the added one took the default; give it back */
  click($('#dyes')); await wait(200);
  let r = cu();
  ok('P2 saved: main address line, main contact, both contacts listed', r.Address === 'House 12, Road 5, Banani, Dhaka 1213' && r.ContactPerson === 'Karim' && r.Phone === '01755123123' && JSON.parse(r.ContactList).length === 2, r);
  ok('P3 the page shows the other contact', /Sumi/.test($('#cv').textContent));
  click($('#cedit')); await wait(20);
  set('c', 0, { left: true }); set('c', 1, { name: 'Sumi Akter' });
  click($('#b50 [data-add="a"]')); set('a', 1, { type: 'Head office', house: '10 Anson Road', district: 'Singapore', country: 'Singapore' }); /* B51: the added one is the default */
  click($('#dyes')); await wait(200);
  r = cu();
  ok('P4 edit: typo fixed, resigned contact kept as left, new main contact and overseas address', r.ContactPerson === 'Sumi Akter' && r.Phone === '01855123123' && r.Address === '10 Anson Road, Singapore, Singapore' && JSON.parse(r.ContactList)[0].left === true && JSON.parse(r.AddrList).length === 2, r);
  click($('#snew')); await wait(20); $('#sp').value = 'Tower 9';
  set('a', 0, { area: 'Gulshan', district: 'Dhaka' }); set('c', 0, { name: 'Rafiq', mobile: '01911000000' });
  click($('#dyes')); await wait(200);
  const s = db("PD.rows('Sites').filter(function(x){return x.Project==='Tower 9'})[0]");
  ok('P5 project: split site address and rep saved', s && s.Address === 'Gulshan, Dhaka' && s.SiteRep === 'Rafiq' && s.SiteRepPhone === '01911000000', s);
  w.DLG.busy = false; w.closeDlg();
  const tok = V("officeLogin('dir@p.com','GoodPass1',false).token");
  ctx.__t = tok; const v = JSON.parse(V("JSON.stringify(officeAcList(__t).sups.filter(function(x){return x.id==='SUP-0971'})[0])"));
  ok('P6 an old vendor opens with its line and contact', v.lists.addresses[0].extra === 'Tongi' && v.lists.contacts[0].name === 'Rahim', v.lists);
  w.acSupEdit(v); set('c', 0, { email: 'r@s.com' }); click($('#dyes')); await wait(200);
  const sp = db("find(PD.rows('Suppliers'),'SupID','SUP-0971')");
  ok('P7 vendor edited, old address unchanged', sp.Email === 'r@s.com' && sp.Address === 'Tongi' && sp.ContactPerson === 'Rahim' && sp.ContactList, sp);
  console.log('page-b50 ' + pass + '/' + (pass + fail)); if (global.ERRS) console.log(global.ERRS.slice(0, 5)); process.exit(0);
})();
